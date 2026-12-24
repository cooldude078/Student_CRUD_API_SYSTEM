from fastapi import FastAPI,HTTPException,Path,Query
from pydantic import BaseModel,Field,EmailStr,computed_field,field_validator  
from typing import Annotated
from fastapi.middleware.cors import CORSMiddleware
import json

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_headers=["*"],
    allow_methods=["*"]
)


@app.get("/")
def greet():
    return{"message":"Hello MotherFather"}

@app.get("/hello")
def hello():
    return{"message":"Welcome To Student CRUD API SYSTEM"}

#Load data
def load_data():
    with open("students.json","r") as file:
       return json.load(file)

#save data 
def save_data(data):
    with open("students.json","w") as file:
     json.dump(data,file,indent=4)

#GET End Point

#Return all Students 
@app.get("/students")
def get_all_students():
    return load_data()

#Return only one particular student
#Path Parameters

@app.get("/students/{student_id}")
def get_one_student(student_id:str=Path(...,description="ID of the Student",examples=['S001'])):
    data = load_data()

    if student_id not in data:
        raise HTTPException(
            detail=f"The student_id{student_id}  not found",
            status_code=404
            )
    return data[student_id]

#Query Parameters 

@app.get("/filter")
def filter(course:str=Query(None,description="Course of the Student",examples="Python")):

    data = load_data()

    if course is None:
        return data

    filtered = {}

    for students_id,info in data.items():
        if info["course"].lower() == course.lower():
            filtered[students_id] = info

    return filtered

#Sorting 
SORT_FIELDS = ['name','age','marks']
SORT_ORDER  = ["asc","desc"]


@app.get("/sort")
def sort(sort_by:str=Query("name",description="Sort by name,age,marks",examples=["marks"]),
         order:str=Query("desc",description="Sort by Order like asc or desc",examples=['asc'])):

    if sort_by not in SORT_FIELDS:
        raise HTTPException(
            detail=f"select from {SORT_FIELDS} only",
            status_code=404)

    
    if order not in SORT_ORDER:
        raise HTTPException(
            detail=f"Select form {order} Only",
            status_code=404

        )


    students = []

    data = load_data()

    for student_id,info in data.items():
        info["id"] = student_id
        students.append(info)

    reverse = (order == "desc")

    sorted_students = sorted(students,key=lambda s: s[sort_by],reverse=reverse)



    return sorted_students

"Paginate"

@app.get("/paginate")
def paginate(
        page:int=Query(1,ge=1,description="Page you want to show "),
        limit : int = Query(2,ge=1,le=100,description="How many students on one page (1 to 100)")
        ):

    data = load_data()

    students =[]
    for student_id,info in data.items:
        info["id"] = student_id
        students.append(info)

    start = (page-1)*limit
    end   = start+limit

    page_student = students[start:end]

    total_students = len(students)


    return {
           "page":page,
           "limit" : limit,
           "total_students" : total_students,
           "students " : page_student       
            }


# POST END Point 
# Now let's create a data 


class CreateStudent(BaseModel):
    id   : str = Field(...,description="Id of the Student ",examples=["S001"])
    name : str = Field(...,description="Name of the Student")
    age  : int = Field(...,description="Age of the student")
    course : str = Field(...,description="Name of the Course")
    marks : int = Field(...,description="Marks of the Student")
    email : EmailStr = Field(...,description="Email of the Student")


    #Custom rule : Name must be alpha and non-Numeric

    @field_validator("name")
    @classmethod
    def check_name(cls,value):

     if not value.replace(" ","").isalpha():
         raise ValueError("Name should be only letters and spaces ")

     return value.title()


    @computed_field
    @property
    def grade(self) -> str:
        if self.marks >= 90:
            return "A+"
        elif self.marks >= 80:
            return "A"
        elif self.marks >= 70:
            return "B"
        elif self.marks >= 60:
            return "C"
        else:
            return "F"




@app.post("/create",status_code=201)
def create(student :CreateStudent):
    data = load_data()

    if student.id in data:
        raise HTTPException(detail=f"student_id Already exits create a new one ",
                            status_code=400)


    data[student.id] = student.model_dump(exclude=["id"])
    save_data(data)


    return {"Message": "Student Created Successfully",
            "student":student}


"PUT - TO Update data"

class UpdateStudent(BaseModel):
    name   :  str | None  = Field(None,min_length=2,max_length=10)
    age    :  int | None  = Field(None,gt=0,le=100)
    course :  str | None  = Field(None,max_length=50)
    marks  :  int | None  = Field(None,ge=0,le=100)
    email  :  EmailStr | None = None


@app.put("/update/{student_id}")

def update_Student(student:UpdateStudent,
                   student_id:str=Path(...,description="ID of the Student need to update")):

    
    data = load_data()

    if student_id not in data:
        raise HTTPException(
            detail="Student id not found",
            status_code=404
            )

    existing_data = data[student_id]

    update =  student.model_dump(exclude_unset=True)

    for key,value in update.items():
        existing_data[key] = value


    student = CreateStudent(id=student_id,**existing_data)

    data[student_id] = student.model_dump(exclude=["id","grade"])
    save_data(data)

    return {"Message":"Student Update Successfully"}


"Delete End point"

@app.delete("/delete/{student_id}")
def delete(student_id : str=Path(...,description="Id of the student",
                               examples=['S001'])):
    data = load_data()
    if student_id not in data:
        raise HTTPException(detail="Student id is not found",
                            status_code=404)

    del data[student_id]
    save_data(data)

    return {"Message":"Student deleted Successfully"}
    


    
    
   




    

    








